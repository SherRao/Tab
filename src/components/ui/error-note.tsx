import { Notice } from "@/components/ui/notice";

/** Spacing per placement: a page-level note sits below the header, a form note inline. */
const VARIANT_CLASSES = {
  page: "mt-6",
  form: "",
} as const;

export function ErrorNote({
  variant,
  children,
  className = "",
}: {
  variant: keyof typeof VARIANT_CLASSES;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Notice tone="error" className={`${VARIANT_CLASSES[variant]} ${className}`.trim()}>
      {children}
    </Notice>
  );
}
