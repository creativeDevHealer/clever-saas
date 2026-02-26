import Stripe from "stripe";

let cachedStripe: Stripe | null = null;

export function getStripe() {
  if (cachedStripe) {
    return cachedStripe;
  }

  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error("Missing STRIPE_SECRET_KEY environment variable.");
  }

  cachedStripe = new Stripe(secretKey, {
    typescript: true,
  });

  return cachedStripe;
}

export function resolveAppUrl(request?: Request) {
  const configured = process.env.APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/$/, "");
  }

  if (!request) {
    throw new Error("APP_URL is missing and request context is not available.");
  }

  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") ?? "http";

  if (!host) {
    throw new Error("Cannot resolve app URL from request headers.");
  }

  return `${proto}://${host}`;
}
