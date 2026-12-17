import "./globals.css";
import ToastHost from "@/components/common/ToastHost";
import PwaInstallBanner from "@/components/common/PwaInstallBanner";
import { LangProvider } from "@/components/common/LangProvider";
import { getServerLang } from "@/lib/i18n/server";

export const metadata = {
  title: "Cricket Mania — Fantasy Cricket Platform",
  description:
    "Build your Fantasy Cricket XI with 4 Auto-Backups, join INR contests, track live ball-by-ball commentary, redeem DreamCoins rewards, and climb the leaderboards.",
  manifest: "/manifest.json",
  icons: {
    icon: "/images/logo-mark.svg",
    apple: "/icons/icon-192.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Cricket Mania",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#071B2D",
};

export default async function RootLayout({ children }) {
  const { lang } = await getServerLang();

  return (
    <html lang={lang}>
      <body className="min-h-screen font-sans bg-[#F4F6F8] text-[#071B2D]">
        <LangProvider initialLang={lang}>
          {children}
          <PwaInstallBanner />
          <ToastHost />
        </LangProvider>
      </body>
    </html>
  );
}
