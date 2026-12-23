/** Centred card used by the sign-in, registration and password pages. */
export function AuthCard({ title, intro, children, footer }: { title: string; intro?: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="container-site flex justify-center py-12 md:py-16">
      <div className="w-full max-w-md">
        <div className="panel p-7 md:p-9">
          <h1 className="text-4xl">{title}</h1>
          {intro && <p className="mt-2 text-stone">{intro}</p>}
          <div className="mt-6">{children}</div>
        </div>
        {footer && <div className="mt-5 text-center text-sm">{footer}</div>}
      </div>
    </div>
  );
}
