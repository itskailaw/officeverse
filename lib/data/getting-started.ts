// The getting-started checklist for a new owner (pure — unit-tested).

export type StepId = "shop" | "telegram" | "logo" | "target" | "furnish" | "launch" | "invite";

export interface StepInput {
  /** marketplace / telegram links from the integrations status; null while it is still loading */
  integrations: { provider: string; status: string }[] | null;
  logoUrl: string | null | undefined;
  salesTarget: number | undefined;
  ceoExtras: number;
  invited: boolean;
  /** the first new-product launch pack was made */
  launched?: boolean;
  /** a cloud office (invites only work there) */
  cloud: boolean;
}

export interface Step {
  id: StepId;
  label: string;
  hint: string;
  done: boolean;
}

const linked = (xs: StepInput["integrations"], ...providers: string[]) => !!xs?.some((i) => providers.includes(i.provider) && i.status === "connected");

export function gettingStartedSteps(x: StepInput): Step[] {
  const steps: Step[] = [
    { id: "shop", label: "Connect your shop", hint: "Shopee or Lazada, so real orders show up.", done: linked(x.integrations, "shopee", "lazada") },
    { id: "telegram", label: "Get alerts on Telegram", hint: "Daily briefing and order alerts on your phone.", done: linked(x.integrations, "telegram") },
    { id: "logo", label: "Add your logo", hint: "On your van and around the office.", done: !!x.logoUrl },
    { id: "target", label: "Set a monthly sales target", hint: "The dashboard tracks your progress.", done: (x.salesTarget ?? 0) > 0 },
    { id: "furnish", label: "Furnish your CEO office", hint: "Pick a cabinet, sofa, plants and more.", done: x.ceoExtras > 0 },
    { id: "launch", label: "Launch a product", hint: "Hand the team a photo: listing, posters, video and price.", done: !!x.launched },
  ];
  if (x.cloud) steps.push({ id: "invite", label: "Invite a teammate", hint: "A partner or staff member, with their own login.", done: x.invited });
  return steps;
}

/** Turn sample data off the first time a real shop is connected (once — the owner can turn it back on). */
export function shouldEndDemo(x: { demoMode: boolean; profile: boolean; alreadyAuto: boolean; integrations: StepInput["integrations"] }): boolean {
  return x.profile && x.demoMode && !x.alreadyAuto && linked(x.integrations, "shopee", "lazada");
}
