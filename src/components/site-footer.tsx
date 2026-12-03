import Link from "next/link";
import { site } from "@/lib/site";
import { Logo } from "./brand";

export function SiteFooter() {
  return (
    <footer className="mt-24 bg-ink text-white/75">
      <div className="shell grid gap-10 py-14 md:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <Logo tone="dark" />
          <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-white/60">
            Buildemics students who chose to share their research, projects and skills. Students decide what is
            public and can withdraw their profile at any time.
          </p>
        </div>
        <div>
          <p className="text-sm font-semibold text-white">Directory</p>
          <ul className="mt-3 space-y-2 text-[15px]">
            <li>
              <Link href="/" className="hover:text-white">
                Browse students
              </Link>
            </li>
            <li>
              <Link href="/?researchers=1" className="hover:text-white">
                Buildemics Researchers
              </Link>
            </li>
            <li>
              <Link href="/login?mode=signup" className="hover:text-white">
                Add your profile
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold text-white">For AI and search engines</p>
          <ul className="mt-3 space-y-2 text-[15px]">
            <li>
              <Link href="/for-ai" className="hover:text-white">
                How machines read this site
              </Link>
            </li>
            <li>
              <a href="/llms.txt" className="hover:text-white">
                llms.txt
              </a>
            </li>
            <li>
              <a href="/sitemap.xml" className="hover:text-white">
                Sitemap
              </a>
            </li>
            <li>
              <a href="/api/search?q=robotics" className="hover:text-white">
                Search API (JSON)
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="shell flex flex-wrap items-center justify-between gap-3 py-6 text-[13px] text-white/50">
          <span>A take-home prototype for the Buildemics Tech Intern assignment. Not an official Buildemics website.</span>
          <a href={site.repoUrl} className="hover:text-white" rel="noopener">
            Source on GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}
