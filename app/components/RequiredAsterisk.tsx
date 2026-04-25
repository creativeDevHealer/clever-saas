type RequiredAsteriskProps = {
  className?: string;
};

/**
 * Red `*` indicating a required form field. The explanation lives in a
 * `<RequiredFieldsHint />` rendered once at the top of the form.
 */
export default function RequiredAsterisk({ className }: RequiredAsteriskProps) {
  return (
    <span className={className ?? "text-rose-500"} aria-hidden>
      *
    </span>
  );
}
