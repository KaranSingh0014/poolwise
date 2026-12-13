"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="max-w-xl">
      <h1 className="font-heading text-4xl">The memo failed to load</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        Something broke while reading the pool. Try again. If it keeps failing, open the sample
        memo.
      </p>
      <Button className="mt-4" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
