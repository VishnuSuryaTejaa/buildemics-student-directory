import Link from "next/link";

export default function NotFound() {
  return (
    <div className="shell py-24 text-center">
      <p className="eyebrow">404</p>
      <h1 className="h2 mt-3">This page isn’t public</h1>
      <p className="lede mx-auto mt-4 max-w-xl">
        If you followed a link to a student’s profile, they may have changed its address or withdrawn it from the
        directory. Students can do that at any time.
      </p>
      <Link href="/" className="btn btn-primary mt-8">
        Browse the directory
      </Link>
    </div>
  );
}
