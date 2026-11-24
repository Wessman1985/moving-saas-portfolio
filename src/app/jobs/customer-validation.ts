import { z } from "zod";
import { customerFields, type CustomerField } from "./customer-details";

const customerSchema = z.object({
  customerType: z.enum(["PRIVATE", "COMPANY"], { error: "Välj kundtyp." }),
  ...Object.fromEntries(customerFields.map(([name, label, , maxLength]) => {
    const text = z.string().max(maxLength, `${label}: använd högst ${maxLength} tecken.`);
    if (name === "customerName") return [name, text.min(1, "Ange kundens namn.")];
    if (name === "email") return [name, text.refine(value => !value || /^[^\s@]+@[^\s@]+$/.test(value), "Ange en giltig e-postadress.")];
    return [name, text];
  })),
});

export function readCustomerDetails(form: FormData) {
  const fields = ["customerType", ...customerFields.map(([name]) => name)] as const;
  const values = Object.fromEntries(fields.map(field => {
    const value = form.get(field);
    return [field, typeof value === "string" ? value.trim() : ""];
  })) as Record<CustomerField, string>;
  const parsed = customerSchema.safeParse(values);
  if (!parsed.success) return { values, error: parsed.error.issues[0].message } as const;

  const type = parsed.data.customerType;
  return {
    values,
    customer: {
      type,
      name: values.customerName,
      phone: values.phone || null,
      email: values.email || null,
      billingAddress: values.billingAddress || null,
      billingPostalCode: values.billingPostalCode || null,
      billingCity: values.billingCity || null,
      organizationNumber: type === "COMPANY" ? values.organizationNumber || null : null,
    },
    customerReference: type === "COMPANY" ? values.customerReference || null : null,
  } as const;
}
