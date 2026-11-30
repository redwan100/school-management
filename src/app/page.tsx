import { Suspense } from "react";
import PublicSchoolLanding from "@/components/public/PublicSchoolLanding";

export const dynamic = "force-dynamic";

export default function Home() {
  return (
    <Suspense
      fallback={
        <div className="h-screen w-full flex items-center justify-center bg-background text-foreground text-sm font-medium">
          Loading Ideal International School Portal...
        </div>
      }
    >
      <PublicSchoolLanding />
    </Suspense>
  );
}
