import { PoolConsole } from "@/components/pool-console";
import { defaultAssumptions } from "@/lib/assumptions";
import { sampleBundle } from "@/lib/sample";

export const metadata = {
  title: "Sample memo",
};

export default function PreviewPage() {
  const bundle = sampleBundle();
  return (
    <PoolConsole
      bundle={bundle}
      initial={{
        assumptions: defaultAssumptions(bundle),
        flags: { feeShareIsDefault: true, feeIsObserved: false },
      }}
    />
  );
}
