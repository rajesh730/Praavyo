import InfoPageShell, { InfoSection } from "@/components/public/InfoPageShell";
import InstallAppButton from "@pravyo/ui/installApp";

export const metadata = {
  title: "Get the Praavyo app",
  description: "Put Praavyo on your Android phone, iPhone or computer.",
  alternates: { canonical: "/install" },
};

const DEVICES = [
  ["Android phone", ["Open www.praavyo.com in Chrome.", "Tap the three dots at the top right.", "Tap “Add to Home screen”, then “Install”."]],
  ["iPhone or iPad", ["Open www.praavyo.com in Safari.", "Tap the Share button, the square with an arrow.", "Tap “Add to Home Screen”, then “Add”."]],
  ["Computer", ["Open www.praavyo.com in Chrome or Edge.", "Click the install picture at the right end of the address bar.", "Click “Install”."]],
];

/** Where an email or a message sends someone who wants the app. The button shows only where the browser can install at once. */
export default function InstallPage() {
  return (
    <InfoPageShell title="Get the Praavyo app" intro="It is free, takes little space and updates by itself.">
      <InstallAppButton buttonClassName="btn btn-primary btn-lg w-full" />
      {DEVICES.map(([device, steps]) => (
        <InfoSection key={device} title={device}>
          <ol>{steps.map((step) => <li key={step} className="!list-decimal">{step}</li>)}</ol>
        </InfoSection>
      ))}
    </InfoPageShell>
  );
}
