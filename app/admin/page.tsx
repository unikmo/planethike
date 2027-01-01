import { listPendingBeneficiaries } from '../../lib/beneficiaries';
import { listAllCities, listPendingDrafts } from '../../lib/cities';
import { getMailOutboxSummary } from '../../lib/mail-outbox';
import {
  countVerifiedCityLeads,
  countVerifiedPreregistrations,
  listVerifiedCityLeads,
  listVerifiedPreregistrations,
} from '../../lib/registrations';
import AdminConsole from './AdminConsole';
import styles from './admin.module.css';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default function AdminPage() {
  const cities = listAllCities();
  const drafts = listPendingDrafts();
  const beneficiaries = listPendingBeneficiaries();
  const preregistrations = listVerifiedPreregistrations();
  const cityLeads = listVerifiedCityLeads();
  const mailOutbox = getMailOutboxSummary();
  return (
    <main className={styles.page}>
      <p>PLANETHIKE SUPER ADMIN</p>
      <h1>City pages and moderation</h1>
      <p className={styles.lead}>Only Super Admin can create city pages, confirm a walk, issue host magic links, and approve City Host drafts. Host edits stay pending until you publish them. Counts and exports include verified records only.</p>
      <AdminConsole
        cities={cities}
        drafts={drafts}
        beneficiaries={beneficiaries}
        verifiedPreregistrationCount={countVerifiedPreregistrations()}
        verifiedCityLeadCount={countVerifiedCityLeads()}
        preregistrations={preregistrations}
        cityLeads={cityLeads}
        mailOutbox={mailOutbox}
      />
    </main>
  );
}
