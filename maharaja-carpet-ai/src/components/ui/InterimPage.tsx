import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { ContactOptions } from "@/components/ui/ContactOptions";
import type { WhatsAppTopic } from "@/lib/whatsapp";

type Props = {
  title: string;
  intro?: string;
  heading: string;
  text: string;
  topic?: WhatsAppTopic;
  links?: { label: string; href: string }[];
};

/**
 * Used for pages whose full feature arrives in a later phase (cart, booking, quotes,
 * accounts, policies). It tells visitors plainly how to proceed today instead of
 * showing buttons that do nothing.
 */
export function InterimPage({ title, intro, heading, text, topic = "general", links = [] }: Props) {
  return (
    <>
      <PageHeader title={title} intro={intro} crumbs={[{ label: title }]} />
      <div className="container-site py-14">
        <div className="max-w-2xl rounded-card border border-ivory-deep bg-white p-8 md:p-10">
          <h2 className="text-3xl">{heading}</h2>
          <p className="mt-3 text-stone">{text}</p>
          <div className="mt-7">
            <ContactOptions topic={topic} />
          </div>
          {links.length > 0 && (
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 border-t border-ivory-deep pt-6">
              {links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="font-semibold text-forest hover:underline underline-offset-4">{l.label}</Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
