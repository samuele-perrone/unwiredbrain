import { BrainMark } from "@/lib/brand-mark";

export function Logo({ className = "w-7 h-7" }: { className?: string }) {
  return <BrainMark className={className} />;
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`font-display font-light leading-[0.9] ${className}`}>
      unwired
      <br />
      brain
    </span>
  );
}
