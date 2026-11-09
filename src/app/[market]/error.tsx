'use client';
import { ErrorState } from '@/components/store/ui';
export default function Error({ reset }: { reset: () => void }) {
  return (
    <div className="store-section">
      <ErrorState retry={reset} />
    </div>
  );
}
