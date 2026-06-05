import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export async function POST(request: Request) {
  const event = await request.json();

  if (event.type === "checkout.session.completed") {
    await stripe.customers.retrieve(event.data.object.customer);
  }

  return Response.json({ received: true });
}
