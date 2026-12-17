import Link from "next/link";

import Icon from "@/components/Icon";
import { BASIC_PRICE, BASIC_TRACKS, PAID_AVAILABILITY, usd } from "@/lib/catalog";

export const metadata = {
  title: "Basic Certificates",
  description: `Explore six Basic Certificates in Biblical Studies. Tuition is ${usd(BASIC_PRICE)} per certificate.`,
};

export default function BasicCertificatesPage() {
  return (
    <main id="main-content" tabIndex={-1}>
      <header className="band page-band">
        <div className="wrap">
          <Link className="crumb" href="/programs">All programs</Link> <span aria-hidden="true">·</span> <Link className="crumb" href="/catalog#basic-certificates">Catalog outline</Link>
          <h1>Basic Certificates</h1>
          <p className="deck">Teenagers ages 13–18 study what Christians believe and how to read the Bible in 40 program hours. Each adult track pairs 50 program hours of biblical study with practice in a particular calling, from preparing sermons to leading a team at work.</p>
          <p className="detail-facts">{usd(BASIC_PRICE)} per certificate · {PAID_AVAILABILITY}</p>
        </div>
      </header>
      <div className="wrap section">
        <ul className="choice-list">
          {BASIC_TRACKS.map((track) => (
            <li key={track.slug}>
              <Link className="choice" href={track.href}>
                <span className="choice-main">
                  <span className="choice-name">{track.audience}{track.ages ? ` · ${track.ages}` : ""}</span>
                  <span className="choice-desc">{track.description}</span>
                </span>
                <span className="choice-side">
                  <span>{track.hours} program hours</span>
                  <Icon name="arrow-right" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="hint">Bought the earlier six-track Basic Certificates pass? It still covers every track. Your tracks are listed in <Link href="/dashboard">My studies</Link>.</p>
      </div>
    </main>
  );
}
