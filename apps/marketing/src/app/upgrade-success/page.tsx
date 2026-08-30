export default function UpgradeSuccessPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-3xl font-extrabold text-[#2D6A4F]">You&apos;re Premium!</h1>
      <p className="mt-4 text-[#6B7280]">
        Thanks for supporting FrugalFindr. Open the app to unlock advance viewing and higher
        posting limits. It may take a minute for your plan to sync.
      </p>
      <a
        href="/"
        className="mt-8 inline-block rounded-xl bg-[#2D6A4F] px-6 py-3 font-semibold text-white"
      >
        Back to home
      </a>
    </div>
  );
}
