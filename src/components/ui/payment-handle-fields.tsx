import {
  EMAIL_MAX_LENGTH,
  OTHER_HANDLE_MAX_LENGTH,
  PAYMENT_SERVICES,
  SERVICE_NAME_MAX_LENGTH,
  type PaymentService,
} from "@/lib/payment-handle-rules";
import { Field } from "@/components/ui/field";
import { common } from "@/content/en/common";
import { account } from "@/content/en/account";

const copy = account.preferences.paymentHandles;

export interface PaymentHandleEntry {
  service: PaymentService;
  /** The service's name, asked for only when `service` is `other`. */
  label: string;
  handle: string;
}

/**
 * The inputs for one payment handle: its service, the service's name when it's
 * "Other", and the handle. They travel as `service`, `label`, and `handle`.
 */
export function PaymentHandleFields({
  value,
  onChange,
  required = false,
  describedBy,
}: {
  value: PaymentHandleEntry;
  onChange: (value: PaymentHandleEntry) => void;
  required?: boolean;
  /** Ids of the caller's hints for the handle input, space-separated. */
  describedBy: string;
}) {
  const { service, label, handle } = value;

  return (
    <>
      <Field label={copy.service} htmlFor="payment-service">
        <select
          id="payment-service"
          name="service"
          value={service}
          onChange={(e) => onChange({ ...value, service: e.target.value as PaymentService })}
          className="input-ink mt-1.5"
        >
          {PAYMENT_SERVICES.map((option) => (
            <option key={option} value={option}>
              {common.paymentServices[option]}
            </option>
          ))}
        </select>
      </Field>
      {service === "other" && (
        <Field label={copy.serviceName} htmlFor="payment-label">
          <input
            id="payment-label"
            name="label"
            required={required}
            maxLength={SERVICE_NAME_MAX_LENGTH}
            value={label}
            onChange={(e) => onChange({ ...value, label: e.target.value })}
            className="input-ink mt-1.5"
          />
        </Field>
      )}
      <Field label={copy.handleLabels[service]} htmlFor="payment-handle">
        <input
          id="payment-handle"
          name="handle"
          required={required}
          maxLength={service === "other" ? OTHER_HANDLE_MAX_LENGTH : EMAIL_MAX_LENGTH}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={handle}
          onChange={(e) => onChange({ ...value, handle: e.target.value })}
          aria-describedby={describedBy}
          className="input-ink mt-1.5 font-mono text-sm"
        />
      </Field>
    </>
  );
}
