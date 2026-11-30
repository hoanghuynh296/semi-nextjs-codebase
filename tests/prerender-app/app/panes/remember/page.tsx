import { MailPage } from "../Mail";

export default function PanesRememberPage() {
  return <MailPage hideList={{ storageKey: "t-list" }} hideSubNav={{ storageKey: "t-subnav" }} />;
}
