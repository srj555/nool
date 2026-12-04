import Link from "next/link";
export const metadata = { title: "How it works" };
export default function HelpPage() {
  return (
    <article className="section prose-page">
      <p className="eyebrow">A more personal way to shop</p>
      <h1>
        A little help.
        <br />
        <em>Every step.</em>
      </h1>
      <div className="notice subtle">
        This is a first look at NOOL. The current collection is made of samples.
        Real orders and deliveries are not open yet.
      </div>
      <h2>Discover your piece</h2>
      <p>
        Browse the collection, choose a size and add pieces to your bag. Hearts
        keep your favourites on this device. Sample prices and availability are
        for exploring the experience only.
      </p>
      <h2>When ordering opens</h2>
      <p>
        You’ll be able to send a request without creating an account. We’ll save
        the request first and give you a reference. You then open WhatsApp and
        tap Send to contact the NOOL team.
      </p>
      <h2>We confirm the details</h2>
      <p>
        The team will confirm your pieces, stock, delivery fee and final total
        before accepting the order. A saved request does not reserve stock. The
        website does not collect payment.
      </p>
      <h2>Ready pieces and made-to-order pieces</h2>
      <p>
        Dubai stock and pieces made especially for you may have different
        delivery dates. Your quote will explain the applicable timing and any
        separate deliveries. We won’t make a delivery promise until it is
        confirmed.
      </p>
      <h2>Fit, changes and returns</h2>
      <p>
        Measurements vary between boutiques. Ask about measurements before
        confirming. The applicable cancellation and return terms will be shared
        before real ordering opens, including any terms for customized garments.
      </p>
      <h2>Looking for your request?</h2>
      <p>
        Use the saved reference page in the same browser session, or{" "}
        <Link href="/account">sign in to your account</Link> when accounts are
        enabled. Your private request details are available only to an
        authorized session.
      </p>
      <Link className="button button-primary" href="/shop">
        Back to the collection
      </Link>
    </article>
  );
}
