import Link from "next/link";

const APP_STORE = process.env.NEXT_PUBLIC_APP_STORE_URL ?? "#download";
const PLAY_STORE = process.env.NEXT_PUBLIC_PLAY_STORE_URL ?? "#download";

export default function HomePage() {
  return (
    <>
      <section className="mx-auto max-w-5xl px-4 py-20 text-center">
        <p className="mb-4 text-sm font-semibold uppercase tracking-wide text-[#E07A5F]">
          Built for thrifters
        </p>
        <h1 className="text-4xl font-extrabold tracking-tight text-[#1B1B1B] md:text-6xl">
          Find today&apos;s yard sales
          <span className="block text-[#2D6A4F]">& thrift treasures near you</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-[#6B7280]">
          Browse yard sales and thrift shops on a map. Hosts share photos and tags —
          exact addresses stay hidden until the sale starts.
        </p>
        <div id="download" className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <a
            href={APP_STORE}
            className="rounded-xl bg-[#2D6A4F] px-6 py-3 font-semibold text-white hover:bg-[#40916C]"
          >
            Download for iOS
          </a>
          <a
            href={PLAY_STORE}
            className="rounded-xl border-2 border-[#2D6A4F] px-6 py-3 font-semibold text-[#2D6A4F] hover:bg-[#2D6A4F]/10"
          >
            Get it on Android
          </a>
        </div>
        <p className="mt-4 text-sm text-[#6B7280]">
          Soft launching locally — App Store links go live after review.
        </p>
      </section>

      <section id="features" className="bg-white py-16">
        <div className="mx-auto grid max-w-5xl gap-8 px-4 md:grid-cols-3">
          {[
            {
              title: "Today's sales on a map",
              body: "See yard sales and thrift shops near you. Filter by clothing, toys, tools, and more.",
            },
            {
              title: "Privacy-first posting",
              body: "Your exact yard sale address and pin appear only during your sale window — enforced in the database.",
            },
            {
              title: "Thrift shops & booths",
              body: "List your shop or booth with hours, photos, and a permanent location pin.",
            },
          ].map((f) => (
            <div key={f.title} className="rounded-2xl border border-[#E5E7EB] bg-[#F8F7F4] p-6">
              <h2 className="text-xl font-bold text-[#1B1B1B]">{f.title}</h2>
              <p className="mt-3 text-[#6B7280]">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="pricing" className="mx-auto max-w-5xl px-4 py-16">
        <h2 className="text-center text-3xl font-extrabold">Simple pricing</h2>
        <p className="mt-2 text-center text-[#6B7280]">Start free. Upgrade when you need more reach.</p>
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-8">
            <h3 className="text-xl font-bold">Free</h3>
            <p className="mt-2 text-3xl font-extrabold">$0</p>
            <ul className="mt-6 space-y-2 text-[#6B7280]">
              <li>3 yard sales per month</li>
              <li>View today&apos;s sales only</li>
              <li>1 thrift listing</li>
            </ul>
          </div>
          <div className="rounded-2xl bg-[#2D6A4F] p-8 text-white">
            <h3 className="text-xl font-bold">Premium</h3>
            <p className="mt-2 text-3xl font-extrabold">$6.99<span className="text-base font-medium">/mo</span></p>
            <ul className="mt-6 space-y-2 text-white/90">
              <li>20 yard sales per month</li>
              <li>View sales up to 7 days ahead</li>
              <li>Unlimited thrift listings</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-4 pb-20 text-center">
        <h2 className="text-2xl font-extrabold">Ready to thrift smarter?</h2>
        <p className="mt-3 text-[#6B7280]">
          Questions? Email{" "}
          <a className="font-semibold text-[#2D6A4F]" href="mailto:support@frugalfindr.com">
            support@frugalfindr.com
          </a>
        </p>
        <Link href="/privacy" className="mt-6 inline-block text-sm text-[#6B7280] underline">
          Read how we protect location privacy →
        </Link>
      </section>
    </>
  );
}
