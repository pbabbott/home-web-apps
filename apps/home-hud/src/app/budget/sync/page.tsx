import { redirect } from 'next/navigation';

// The sync controls and run history now live on the audit page.
export default function Page() {
  redirect('/budget/audit');
}
