import "dotenv/config";
import Stripe from "stripe";
import { randomUUID } from "node:crypto";

const testing = process.env.NODE_ENV === "test";
const stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null;

// False when no Stripe key is set up (the tests use a fake instead of Stripe)
export const paymentsReady = testing || Boolean(stripe);

// Ask Stripe to start a payment for this amount
export async function createPayment({ orderPublicId, amountCents, email }) {
  if (testing) return { id: `pi_test_${randomUUID()}`, clientSecret: "secret_test" };

  const intent = await stripe.paymentIntents.create(
    {
      amount: amountCents,
      currency: "usd",
      automatic_payment_methods: { enabled: true },
      receipt_email: email,
      metadata: { order: orderPublicId },
    },
    { idempotencyKey: `order-${orderPublicId}` } // the same order never creates two payments
  );
  return { id: intent.id, clientSecret: intent.client_secret };
}

// Ask Stripe whether this payment really went through
export async function getPaymentStatus(intentId) {
  if (testing) return "requires_payment_method";
  return (await stripe.paymentIntents.retrieve(intentId)).status;
}

export async function cancelPayment(intentId) {
  if (testing || !stripe) return;
  try {
    await stripe.paymentIntents.cancel(intentId);
  } catch {
    // it was already finished, nothing to cancel
  }
}