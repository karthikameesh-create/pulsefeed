import type { Metadata } from "next";
import Image from "next/image";
import { Info, Layers, ListFilter, Moon, Tags, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { PageIntro } from "@/components/dashboard/page-intro";
import { Appearance, ContentTypes, Interests, NewsPreference, ResetPreferences } from "@/features/preferences/settings-controls";

export const metadata: Metadata = { title: "Settings" };

function PreferencePanel({ title, description, icon: Icon, children }: {
  title: string;
  description: string;
  icon: LucideIcon;
  children?: ReactNode;
}) {
  return (
    <section className="preference-panel">
      <div className="preference-heading">
        <span className="state-icon"><Icon size={19} aria-hidden="true" /></span>
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

export default function SettingsPage() {
  return (
    <>
      <PageIntro title="Settings" description="Changes apply immediately in this browser." />
      <div className="settings-list">
        <PreferencePanel title="Preferred content types" description="Choose at least one source for All content. Individual tabs stay available for exploration." icon={Layers}>
          <ContentTypes />
        </PreferencePanel>
        <PreferencePanel title="Content interests" description="Prioritize topics and guide movie suggestions in All content. Select all or none for broad results." icon={Tags}>
          <Interests />
        </PreferencePanel>
        <PreferencePanel title="News" description="Choose the headline category for All content and the News tab." icon={ListFilter}>
          <NewsPreference />
        </PreferencePanel>
        <PreferencePanel title="Appearance" description="Switch themes immediately or follow your device with System." icon={Moon}>
          <Appearance />
        </PreferencePanel>
        <ResetPreferences />
        <PreferencePanel title="About & Credits" icon={Info} description="Live NewsAPI headlines are available only in local development. Public deployments can show fictional demo news. Social posts and engagement counts are simulated.">
          <p className="text-sm">This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
          <a
            className="mt-3 inline-flex rounded-md bg-[#032541] px-3 py-2"
            href="https://www.themoviedb.org/"
            target="_blank"
            rel="noopener noreferrer"
          >
            <Image
              src="/branding/tmdb-logo.svg"
              alt="Visit TMDB (opens in a new tab)"
              width={56}
              height={24}
              className="h-auto"
            />
          </a>
        </PreferencePanel>
      </div>
    </>
  );
}
