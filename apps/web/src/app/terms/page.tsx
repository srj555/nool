import Link from "next/link";
export const metadata = { title: "Shopping with NOOL" };
export default function TermsPage() {
  return (
    <article className="section prose-page">
      <p className="eyebrow">Clear expectations</p>
      <h1>
        Shopping with <em>NOOL.</em>
      </h1>
      <div className="notice subtle">
        This is a preview collection. Samples are not offers for sale. No real
        orders or payments can be completed in preview mode.
      </div>
      <h2>What you see today</h2>
      <p>
        Product details, boutique profiles, images and prices in the sample
        collection demonstrate the planned experience. They do not represent
        confirmed boutique partnerships or verified stock.
      </p>
      <h2>How future requests will work</h2>
      <p>
        A submitted request will be an enquiry for the selected pieces.
        Availability, delivery, applicable charges and the final total must be
        confirmed by the team and accepted by you before the order is confirmed.
      </p>
      <h2>Payments and delivery</h2>
      <p>
        The initial website will not collect online payments. Approved payment
        arrangements and delivery coverage will be explained before a real order
        is accepted. You should not send card details in a request or WhatsApp
        message.
      </p>
      <h2>Final business terms</h2>
      <p>
        Seller identification, customer contact details, invoices, delivery
        coverage and cancellation/return terms must be finalized and published
        before the live shop opens. Customized and made-to-order pieces will
        have clear terms disclosed before confirmation.
      </p>
      <p>
        <Link href="/help">Read how the experience works</Link>, or{" "}
        <Link href="/shop">explore the sample collection</Link>.
      </p>
    </article>
  );
}
