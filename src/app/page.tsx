import { Wordmark } from "@/components/wordmark";

export default function Home() {
  return (
    <div className="landing flex min-h-svh flex-1 flex-col">
      <header className="mx-auto w-full max-w-6xl px-6 py-7 sm:px-10 sm:py-9">
        <Wordmark />
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-6 py-14 sm:px-10 sm:py-20">
        <div className="hero-panel relative isolate w-full overflow-hidden rounded-panel border border-border px-6 py-14 sm:px-12 sm:py-20 lg:px-16 lg:py-24">
          <div className="signal-art" aria-hidden="true" />
          <div className="relative max-w-xl">
            <div className="mb-7 h-1 w-10 rounded-full bg-accent-soft" aria-hidden="true" />
            <h1 className="text-[clamp(2.5rem,8vw,5.5rem)] leading-[1.02] font-semibold tracking-[-0.065em]">
              Your world, <span className="block text-accent-soft">curated.</span>
            </h1>
            <p className="mt-7 max-w-md text-base leading-relaxed text-muted sm:text-lg">
              PulseFeed is a personalized content intelligence dashboard designed
              to bring news, movie recommendations, and social posts into one
              feed.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
