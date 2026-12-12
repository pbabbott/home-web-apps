import { redirect } from 'next/navigation';

// The audit log moved to the Sync page.
export default function Page() {
  redirect('/budget/sync');
}
