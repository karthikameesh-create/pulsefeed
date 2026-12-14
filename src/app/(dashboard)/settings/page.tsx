import type { Metadata } from "next";
import { Layers, ListFilter, Moon, Tags, type LucideIcon } from "lucide-react";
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
      <PageIntro title="Settings" description="Changes apply for this session and reset on refresh." />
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
      </div>
    </>
  );
}
