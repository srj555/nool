import Link from "next/link";
import { Knot } from "@/components/icons";
export default function NotFound() {
  return (
    <div className="section empty-state">
      <Knot />
      <p className="eyebrow">A loose thread</p>
      <h1>This page isn’t here.</h1>
      <p>
        The link may have changed. Let’s find your way back to the collection.
      </p>
      <Link className="button button-primary" href="/shop">
        Explore NOOL
      </Link>
    </div>
  );
}
