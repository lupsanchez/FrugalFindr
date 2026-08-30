import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms governing use of FrugalFindr.",
};

export default function TermsPage() {
  return (
    <article className="prose prose-neutral mx-auto max-w-3xl px-4 py-16">
      <h1>Terms of Service</h1>
      <p className="text-sm text-[#6B7280]">Last updated: July 29, 2026</p>
      <p>
        By using FrugalFindr (the &quot;Service&quot;), you agree to these Terms. If you do not agree,
        do not use the Service.
      </p>

      <h2>The Service</h2>
      <p>
        FrugalFindr helps users discover yard sales and thrift shops and allows hosts to post
        listings with photos, schedules, and location information. We do not host, operate, or
        guarantee any physical sale or store.
      </p>

      <h2>Accounts</h2>
      <ul>
        <li>You must provide accurate account information.</li>
        <li>You are responsible for activity under your account.</li>
        <li>You may delete your account from the Profile screen.</li>
      </ul>

      <h2>User content</h2>
      <p>
        You retain ownership of content you post. You grant FrugalFindr a license to host and display
        that content to operate the Service. You must not post illegal, harmful, misleading, or
        infringing content. We may remove content and suspend accounts that violate these Terms.
      </p>

      <h2>Location and privacy</h2>
      <p>
        Yard sale exact locations are intended to be visible only during the sale window. Do not
        attempt to circumvent privacy controls. See our{" "}
        <a href="/privacy">Privacy Policy</a> for details.
      </p>

      <h2>Subscriptions</h2>
      <p>
        Free and Premium tiers include different posting and viewing limits. Paid subscriptions are
        billed via Stripe (web) or Apple/Google (mobile). Refunds follow the billing platform&apos;s
        policies. Limits may change with notice.
      </p>

      <h2>Acceptable use</h2>
      <ul>
        <li>No scraping, spam, or automated abuse</li>
        <li>No harassment or safety threats</li>
        <li>No posting fake sales to collect personal information</li>
        <li>Report problematic listings with the in-app Report flow</li>
      </ul>

      <h2>Disclaimers</h2>
      <p>
        Listings are provided by users. FrugalFindr does not warrant accuracy of sale times,
        inventory, or addresses. Use the Service at your own risk. To the fullest extent permitted
        by law, the Service is provided &quot;as is&quot; without warranties.
      </p>

      <h2>Limitation of liability</h2>
      <p>
        To the fullest extent permitted by law, FrugalFindr is not liable for indirect, incidental,
        or consequential damages arising from use of the Service or attendance at any third-party
        yard sale or thrift location.
      </p>

      <h2>Contact</h2>
      <p>
        <a href="mailto:support@frugalfindr.com">support@frugalfindr.com</a>
      </p>
      <p className="text-sm text-[#6B7280]">
        This document is a technical draft for product launch. Have counsel review before publishing.
      </p>
    </article>
  );
}
