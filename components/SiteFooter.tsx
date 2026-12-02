import Image from "next/image";
import Link from "next/link";

import { getCurriculum } from "@/lib/curriculum";

export default function SiteFooter() {
  const { program } = getCurriculum();
  const { phone, email } = program.contact;

  return (
    <footer className="sitefoot">
      <div className="inner">
        <div>
          <Link href="/" className="footer-brand" aria-label={`${program.institute} home`}>
            <Image src="/assets/kti-brand-2026.png" alt="" width={1536} height={1024} sizes="64px" />
            <span>{program.institute}</span>
          </Link>
        </div>
        <nav aria-label="Footer navigation">
          <Link href="/catalog">Program catalog</Link>
          <Link href="/dashboard">Student hub</Link>
          <Link href="/scholarship">Scholarships</Link>
          <Link href="/privacy">Privacy</Link>
        </nav>
        <address>
          <a href={`mailto:${email}`}>{email}</a>
          <a href={`tel:${phone.replace(/\s/g, "")}`}>{phone}</a>
        </address>
      </div>
    </footer>
  );
}
