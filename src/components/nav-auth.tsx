"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { authClient } from "@/lib/auth-client";

/**
 * Session-aware nav, rendered on the client so public pages stay static
 * (cached and fast for people and crawlers).
 */
export function NavAuth() {
  const { data, isPending, refetch } = authClient.useSession();
  const router = useRouter();
  const pathname = usePathname();

  // Server actions (demo login, account deletion) change the session without the
  // client knowing, so check again whenever the page changes.
  const lastPath = useRef(pathname);
  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    refetch();
  }, [pathname, refetch]);

  if (isPending) return <span className="inline-block h-10 w-[148px]" aria-hidden="true" />;

  if (!data) {
    return (
      <>
        <Link href="/login" className="btn btn-ghost">
          Log in
        </Link>
        <Link href="/login?mode=signup" className="btn btn-primary">
          <span className="sm:hidden">Join</span>
          <span className="hidden sm:inline">Add your profile</span>
        </Link>
      </>
    );
  }

  const role = (data.user as { role?: string }).role;
  return (
    <>
      {role === "ADMIN" && (
        <Link href="/admin" className="btn btn-ghost">
          Admin
        </Link>
      )}
      <button
        type="button"
        className="btn btn-ghost hidden sm:inline-flex"
        onClick={async () => {
          await authClient.signOut();
          router.push("/");
          router.refresh();
        }}
      >
        Log out
      </button>
      <Link href="/dashboard" className="btn btn-primary">
        My profile
      </Link>
    </>
  );
}
