"use client";
import Link from "next/link";
import { Icon } from "@/components/icons";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="section empty-state">
      <Icon name="leaf" size={38} />
      <h1>A little pause.</h1>
      <p>We couldn’t open this page. Please try again.</p>
      <div className="inline-actions">
        <button className="button button-primary" onClick={reset}>
          Try again
        </button>
        <Link className="button button-secondary" href="/">
          Back home
        </Link>
      </div>
    </div>
  );
}
