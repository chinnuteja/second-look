import { Home } from "@/components/Home";
import { localToday } from "@/engine";
import { hasAi } from "@/server/env";

export const revalidate = 3600;

export default function Page() {
  return (
    <main id="main" data-wide="">
      <Home today={localToday()} hasAi={hasAi()} />
    </main>
  );
}
