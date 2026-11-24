"use server";

import { revalidatePath } from "next/cache";
import { requireSuperadmin } from "../../lib/access";
import { getPrisma } from "../../lib/prisma";
import { encryptBankDetails } from "./bank-details";

type State = { error?: string; message?: string };

export async function saveStaffProfile(id: string, _state: State, form: FormData): Promise<State> {
  await requireSuperadmin();
  const field = (name: string) => String(form.get(name) ?? "").trim();
  const name = field("name");
  const address = field("address");
  const postalCode = field("postalCode");
  const city = field("city");
  const phone = field("phone");
  const bank = field("bank");
  const clearing = field("clearing").replace(/[ -]/g, "");
  const account = field("account").replace(/[ -]/g, "");
  if (!name || [name, city, bank].some(value => value.length > 100) || address.length > 200
    || postalCode.length > 20 || phone.length > 40) return { error: "Kontrollera namn och kontaktuppgifter." };
  if (clearing && !/^\d{4,5}$/.test(clearing) || account && !/^\d{1,20}$/.test(account)) {
    return { error: "Ange ett clearingnummer med fyra eller fem siffror och ett kontonummer med högst 20 siffror." };
  }

  try {
    const profile = {
      address: address || null, postalCode: postalCode || null, city: city || null,
      phone: phone || null, bank: bank || null, bankDetails: encryptBankDetails(id, clearing, account),
    };
    await getPrisma().user.update({
      where: { id }, data: { name, staffProfile: { upsert: { create: profile, update: profile } } },
    });
  } catch {
    return { error: "Personaluppgifterna kunde inte sparas." };
  }
  revalidatePath("/", "layout");
  return { message: "Personaluppgifterna sparades." };
}

export async function setStaffArchived(id: string, archive: boolean, _state: State, form: FormData): Promise<State> {
  const viewer = await requireSuperadmin();
  if (id === viewer.id || (archive && form.get("confirm") !== "on")) {
    return { error: "Bekräfta att personalkontot ska arkiveras." };
  }
  try {
    await getPrisma().$transaction(async tx => {
      await tx.user.update({
        where: { id, role: "staff", archivedAt: archive ? null : { not: null } },
        data: { archivedAt: archive ? new Date() : null, temporaryRole: null, temporaryRoleUntil: null },
      });
      await tx.session.deleteMany({ where: { userId: id } });
    });
  } catch {
    return { error: "Kontot kunde inte uppdateras. Ladda om sidan och försök igen." };
  }
  revalidatePath("/", "layout");
  return { message: archive ? "Personalkontot arkiverades." : "Personalkontot återaktiverades." };
}
