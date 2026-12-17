import PublicHeader from "@/components/common/PublicHeader";
import PublicFooter from "@/components/common/PublicFooter";

export const dynamic = "force-dynamic";

export default function PublicLayout({ children }) {
  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F8]">
      <PublicHeader />
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {children}
      </main>
      <PublicFooter />
    </div>
  );
}
