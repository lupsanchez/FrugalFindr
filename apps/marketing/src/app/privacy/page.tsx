import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How FrugalFindr collects, uses, and protects your data.",
};

export default function PrivacyPage() {
  return (
    <article className="prose prose-neutral mx-auto max-w-3xl px-4 py-16">
      <h1>Privacy Policy</h1>
      <p className="text-sm text-[#6B7280]">Last updated: July 29, 2026</p>
      <p>
        FrugalFindr (&quot;we&quot;, &quot;us&quot;) operates the FrugalFindr mobile and web application
        and website at frugalfindr.com. This policy explains what we collect and why.
      </p>

      <h2>Information we collect</h2>
      <ul>
        <li><strong>Account data:</strong> email, display name, profile details you provide.</li>
        <li><strong>Listing data:</strong> yard sale and thrift listing content, photos, addresses, and schedules.</li>
        <li><strong>Location:</strong> approximate device location (with permission) to show nearby listings. Yard sale exact addresses are stored securely and only shown to other users during the sale window.</li>
        <li><strong>Optional analytics:</strong> if you opt in, we collect coarse location events for aggregated thrift-area insights. Individual trails are never shown to other users.</li>
        <li><strong>Usage events:</strong> product funnel events (signup, search, post, upgrade) to improve the service.</li>
        <li><strong>Payment data:</strong> processed by Stripe (web) and Apple/Google via RevenueCat (mobile). We do not store full card numbers.</li>
      </ul>

      <h2>How we use information</h2>
      <ul>
        <li>Provide map and list discovery of yard sales and thrift listings</li>
        <li>Enforce freemium limits and subscriptions</li>
        <li>Send transactional emails (account, password reset)</li>
        <li>Moderate reports and keep the community safe</li>
        <li>Improve product performance and reliability</li>
      </ul>

      <h2>Yard sale location privacy</h2>
      <p>
        Exact yard sale coordinates and street addresses are visible to other users only between
        the listing&apos;s start and end time. Before and after that window, other users see city/area
        information only. Hosts can always see their own listing details.
      </p>

      <h2>Sharing</h2>
      <p>
        We use service providers including Supabase (database/auth/storage), Mapbox (maps/geocoding),
        Stripe, RevenueCat, and hosting providers. We do not sell personal information.
      </p>

      <h2>Your choices</h2>
      <ul>
        <li>Update or delete your profile in the app</li>
        <li>Opt in or out of location analytics in Profile</li>
        <li>Request account deletion in Profile (required for App Store compliance)</li>
        <li>Contact <a href="mailto:support@frugalfindr.com">support@frugalfindr.com</a></li>
      </ul>

      <h2>Children</h2>
      <p>FrugalFindr is not directed to children under 13. Do not create an account if you are under 13.</p>

      <h2>Changes</h2>
      <p>We may update this policy. Material changes will be posted on this page with a new date.</p>

      <h2>Contact</h2>
      <p>
        Email: <a href="mailto:support@frugalfindr.com">support@frugalfindr.com</a>
        <br />
        Website: <a href="https://frugalfindr.com">https://frugalfindr.com</a>
      </p>
      <p className="text-sm text-[#6B7280]">
        This document is a technical draft for product launch. Have counsel review before publishing.
      </p>
    </article>
  );
}
