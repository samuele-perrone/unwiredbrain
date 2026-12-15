import { googleConfigured, signInEnabled } from "@/lib/google";
import type { User } from "@/lib/social";
import { GoogleG } from "./icons";
import { AccountMenu } from "./AccountMenu";

export const signInHref = (next = "/") =>
  googleConfigured() ? `/api/auth/google?next=${encodeURIComponent(next)}` : `/api/auth/test?next=${encodeURIComponent(next)}`;

export function Avatar({ user, className = "h-9 w-9" }: { user: User; className?: string }) {
  return user.picture ? (
    // eslint-disable-next-line @next/next/no-img-element -- tiny Google profile photo, not worth the image optimiser
    <img src={user.picture} alt="" referrerPolicy="no-referrer" className={`${className} rounded-full object-cover`} />
  ) : (
    <span className={`${className} rounded-full bg-ink text-paper grid place-items-center font-display font-semibold`} aria-hidden="true">
      {user.name.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** Header: the reader's avatar (opens a menu with Your account, Starred, Sign out), or "Sign in". */
export function AccountButton({ user }: { user: User | null }) {
  if (user) return <AccountMenu name={user.name} email={user.email} avatar={<Avatar user={user} />} />;
  if (!signInEnabled()) return null;
  return (
    <a href={signInHref()} className="press press-sm">
      <GoogleG className="h-4 w-4" /> Sign in
    </a>
  );
}

export function GoogleButton({ next = "/", label = "Sign in with Google" }: { next?: string; label?: string }) {
  return (
    <a href={signInHref(next)} className="press !rounded-full !bg-white !text-[#1f1f1f] !border-[#747775] gap-3 px-5 font-medium">
      <GoogleG /> {label}
    </a>
  );
}
