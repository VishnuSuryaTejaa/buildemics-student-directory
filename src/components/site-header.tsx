import Link from "next/link";
import { Logo } from "./brand";
import { NavAuth } from "./nav-auth";

export function SiteHeader() {
  return (
    <>
      <div className="bg-ink text-white">
        <p className="shell py-2 text-center text-[13px] leading-snug sm:text-[14px]">
          <span className="hidden sm:inline">
            Prototype for the Buildemics Tech Intern assignment. Profiles tagged “Sample” are demos, not real students.{" "}
          </span>
          <span className="sm:hidden">Prototype · “Sample” profiles are demos. </span>
          <Link href="/for-ai" className="font-medium whitespace-nowrap text-lilac hover:underline">
            How AI finds these profiles →
          </Link>
        </p>
      </div>
      <header className="sticky top-0 z-40 border-b border-line bg-white/75 backdrop-blur-md">
        <div className="shell flex h-[72px] items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-3" aria-label="Buildemics Student Directory, home">
            <Logo />
            <span className="hidden border-l border-line pl-3 text-[15px] font-medium text-muted lg:inline">
              Student Directory
            </span>
          </Link>
          <nav aria-label="Main" className="flex items-center gap-1 sm:gap-2">
            <Link href="/" className="btn btn-ghost hidden md:inline-flex">
              Directory
            </Link>
            <Link href="/for-ai" className="btn btn-ghost hidden md:inline-flex">
              For AI
            </Link>
            <NavAuth />
          </nav>
        </div>
      </header>
    </>
  );
}
