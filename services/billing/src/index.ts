import Stripe from "stripe";
import { getDb, type Plan, type SubscriptionStatus } from "@beijiguang/db";

let stripeClient: Stripe | null = null;

export function getStripe(): Stripe {
  if (!stripeClient) {
    if (!process.env.STRIPE_SECRET_KEY) throw new Error("STRIPE_NOT_CONFIGURED");
    stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY, { typescript: true });
  }
  return stripeClient;
}

function planForPrice(priceId: string): Plan {
  if (priceId && priceId === process.env.STRIPE_PRICE_ENTERPRISE) return "enterprise";
  if (priceId && priceId === process.env.STRIPE_PRICE_PRO) return "pro";
  return "free";
}

function mapStatus(status: Stripe.Subscription.Status): SubscriptionStatus {
  if (status === "active" || status === "trialing" || status === "past_due" || status === "canceled" || status === "unpaid" || status === "incomplete") return status;
  return "incomplete";
}

export class BillingService {
  async createCheckout(userId: string, email: string, priceId: string) {
    const plan = planForPrice(priceId);
    if (plan === "free") throw new Error("INVALID_STRIPE_PRICE");
    const db = getDb();
    const existing = await db.subscription.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } });
    let customerId = existing?.stripeCustomerId;
    if (!customerId) {
      const customer = await getStripe().customers.create({ email, metadata: { userId } });
      customerId = customer.id;
      if (existing) await db.subscription.update({ where: { id: existing.id }, data: { stripeCustomerId: customerId, plan, status: "incomplete" } });
      else await db.subscription.create({ data: { userId, stripeCustomerId: customerId, plan, status: "incomplete" } });
    }
    const session = await getStripe().checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      line_items: [{ price: priceId, quantity: 1 }],
      allow_promotion_codes: true,
      success_url: `${process.env.WEB_URL}/dashboard/billing?checkout=success`,
      cancel_url: `${process.env.WEB_URL}/dashboard/billing?checkout=cancelled`,
      client_reference_id: userId,
      metadata: { userId, plan },
    });
    return { id: session.id, url: session.url };
  }

  async createPortal(customerId: string) {
    return getStripe().billingPortal.sessions.create({ customer: customerId, return_url: `${process.env.WEB_URL}/dashboard/billing` });
  }

  constructWebhook(rawBody: Buffer, signature: string): Stripe.Event {
    if (!process.env.STRIPE_WEBHOOK_SECRET) throw new Error("STRIPE_WEBHOOK_NOT_CONFIGURED");
    return getStripe().webhooks.constructEvent(rawBody, signature, process.env.STRIPE_WEBHOOK_SECRET);
  }

  async processEvent(event: Stripe.Event): Promise<void> {
    const db = getDb();
    const existing = await db.paymentLog.findUnique({ where: { stripeEventId: event.id } });
    if (existing?.processed) return;
    await db.paymentLog.upsert({ where: { stripeEventId: event.id }, create: { stripeEventId: event.id, type: event.type, payload: event as never }, update: {} });
    try {
      if (event.type === "checkout.session.completed") {
        const session = event.data.object;
        const userId = session.metadata?.userId ?? session.client_reference_id;
        if (userId && session.customer && session.subscription) {
          await db.subscription.upsert({
            where: { stripeSubscriptionId: String(session.subscription) },
            create: { userId, stripeCustomerId: String(session.customer), stripeSubscriptionId: String(session.subscription), status: "active", plan: session.metadata?.plan === "enterprise" ? "enterprise" : "pro" },
            update: { stripeCustomerId: String(session.customer), status: "active" },
          });
        }
      }
      if (event.type === "customer.subscription.created" || event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
        const subscription = event.data.object;
        const priceId = subscription.items.data[0]?.price.id;
        const mappedPlan = planForPrice(priceId ?? "");
        const plan: Plan = subscription.status === "canceled" || subscription.status === "unpaid" ? "free" : mappedPlan;
        const customerId = String(subscription.customer);
        const existingSubscription = await db.subscription.findFirst({ where: { stripeCustomerId: customerId } });
        if (existingSubscription) {
          const periodStart = subscription.current_period_start;
          const periodEnd = subscription.current_period_end;
          await db.subscription.update({ where: { id: existingSubscription.id }, data: { stripeSubscriptionId: subscription.id, stripePriceId: priceId, plan, status: mapStatus(subscription.status), cancelAtPeriodEnd: subscription.cancel_at_period_end, currentPeriodStart: periodStart ? new Date(periodStart * 1000) : null, currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000) : null } });
          await db.user.update({ where: { id: existingSubscription.userId }, data: { monthlyTokenQuota: plan === "enterprise" ? 1_000_000_000n : plan === "pro" ? 10_000_000n : 100_000n } });
        }
      }
      if (event.type === "invoice.paid" || event.type === "invoice.payment_failed") {
        const invoice = event.data.object;
        const customerId = String(invoice.customer);
        const subscription = await db.subscription.findFirst({ where: { stripeCustomerId: customerId } });
        if (subscription) {
          await db.invoice.upsert({ where: { stripeInvoiceId: invoice.id }, create: { userId: subscription.userId, stripeInvoiceId: invoice.id, amountDue: invoice.amount_due, amountPaid: invoice.amount_paid, currency: invoice.currency, status: event.type === "invoice.paid" ? "paid" : "open", hostedUrl: invoice.hosted_invoice_url, pdfUrl: invoice.invoice_pdf }, update: { amountPaid: invoice.amount_paid, status: event.type === "invoice.paid" ? "paid" : "open" } });
          if (event.type === "invoice.payment_failed") await db.subscription.update({ where: { id: subscription.id }, data: { status: "past_due" } });
        }
      }
      await db.paymentLog.update({ where: { stripeEventId: event.id }, data: { processed: true, processedAt: new Date() } });
    } catch (error) {
      await db.paymentLog.update({ where: { stripeEventId: event.id }, data: { error: error instanceof Error ? error.message : "Unknown webhook error" } });
      throw error;
    }
  }
}

export const billingService = new BillingService();
