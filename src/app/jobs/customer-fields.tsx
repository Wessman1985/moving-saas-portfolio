"use client";

import { useState } from "react";
import { customerFields, type CustomerValues } from "./customer-details";

type AddressField = "billingAddress" | "billingPostalCode" | "billingCity";

export function CustomerFields({
  values, disabled, fieldClassName, fieldsetClassName, readOnly = false, showReference = true, onBillingAddressChange,
}: {
  values?: CustomerValues;
  disabled: boolean;
  fieldClassName?: string;
  fieldsetClassName?: string;
  readOnly?: boolean;
  showReference?: boolean;
  onBillingAddressChange?: (name: AddressField, value: string) => void;
}) {
  const [type, setType] = useState<string>();
  const customerType = type ?? values?.customerType ?? "PRIVATE";

  return (
    <fieldset className={fieldsetClassName} disabled={disabled}>
      <legend>Kunduppgifter</legend>
      <label className={fieldClassName}>
        Kundtyp
        <select disabled={readOnly} name="customerType" value={customerType} onChange={(event) => setType(event.target.value)}>
          <option value="PRIVATE">Privatperson</option>
          <option value="COMPANY">Företag</option>
        </select>
      </label>
      {customerFields.map(([name, label, inputType, maxLength]) => {
        if (name === "customerReference" && !showReference) return null;
        const companyOnly = name === "organizationNumber" || name === "customerReference";
        const addressField = name === "billingAddress" || name === "billingPostalCode" || name === "billingCity";
        return (
          <label key={name} className={fieldClassName} hidden={companyOnly && customerType !== "COMPANY"}>
            {label}
            <input name={name} type={inputType} maxLength={maxLength}
              disabled={companyOnly && customerType !== "COMPANY"}
              {...(onBillingAddressChange && addressField ? {
                value: values?.[name] ?? "",
                onChange: (event: React.ChangeEvent<HTMLInputElement>) => onBillingAddressChange(name, event.target.value),
              } : { defaultValue: values?.[name] })}
              readOnly={readOnly && name !== "customerReference"} required={name === "customerName"} />
          </label>
        );
      })}
    </fieldset>
  );
}
