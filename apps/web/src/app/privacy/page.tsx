export const metadata = { title: "Privacy" };
export default function PrivacyPage() {
  return (
    <article className="section prose-page">
      <p className="eyebrow">Your information, treated with care</p>
      <h1>
        A note on <em>privacy.</em>
      </h1>
      <div className="notice subtle">
        NOOL is currently a preview. This notice describes the preview
        experience. The business privacy notice and contact details must be
        finalized before real ordering opens.
      </div>
      <h2>Your bag and saved pieces</h2>
      <p>
        Your selected pieces, quantities and favourites are stored in your
        browser on this device. Clearing your browser’s site data removes that
        information. Contact details are not saved in the bag’s browser storage.
      </p>
      <h2>Accounts and requests</h2>
      <p>
        When these services are enabled, signing in uses an emailed code. A
        submitted request contains the contact details and selected pieces you
        choose to provide. Private request information is restricted to its
        authorized customer session and NOOL staff.
      </p>
      <h2>WhatsApp</h2>
      <p>
        Opening WhatsApp takes you to a separate service. The prepared message
        includes your request reference and a short summary. You choose whether
        to send it. WhatsApp’s own privacy terms apply to your conversation
        there.
      </p>
      <h2>Service providers</h2>
      <p>
        The website uses hosting and, when configured, account and database
        services to operate. Service logs may contain technical details needed
        to provide and protect the site. The final privacy notice will identify
        the business, relevant providers, retention periods and how to contact
        us about your information.
      </p>
      <h2>Before launch</h2>
      <p>
        Real orders remain closed while the operating business, catalogue,
        contact channels and policies are prepared. Please avoid entering
        private information into sample product descriptions or other public
        content.
      </p>
    </article>
  );
}
