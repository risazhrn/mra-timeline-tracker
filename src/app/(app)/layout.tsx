import { AuthGate } from "@/components/AuthProvider";
import { DataProvider } from "@/components/DataProvider";
import { MobileTop, Sidebar } from "@/components/Sidebar";

/** Every app page needs a signed-in admin; /login lives outside this group and has no sidebar. */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <AuthGate>
      <DataProvider>
        <div className="flex min-h-screen">
          <Sidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <MobileTop />
            <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 px-4 pb-24 pt-5 sm:px-6 lg:px-8 lg:pb-10 lg:pt-7">
              {children}
            </main>
          </div>
        </div>
      </DataProvider>
    </AuthGate>
  );
}
