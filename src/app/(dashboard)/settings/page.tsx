import type { Metadata } from "next";
import { Layers, ListFilter, Moon, Tags, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { PageIntro } from "@/components/dashboard/page-intro";
import { ThemePreference } from "@/features/preferences/theme-preference";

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
      <PageIntro title="Settings" description="Preview the controls planned for your PulseFeed workspace." />
      <div className="settings-list">
        <PreferencePanel title="Content interests" description="Coming soon · Choose topics to shape your feed." icon={Tags} />
        <PreferencePanel title="Preferred content types" description="Coming soon · Set your default mix of news, movies, and social posts." icon={Layers} />
        <PreferencePanel title="Appearance" description="Coming soon · Switch themes and save your choice." icon={Moon}>
          <dl><ThemePreference /></dl>
        </PreferencePanel>
        <PreferencePanel title="Feed preferences" description="Coming soon · Customize how your feed is organized." icon={ListFilter} />
      </div>
    </>
  );
}
