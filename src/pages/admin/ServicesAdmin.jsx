import { PageHeader } from '../../components/admin/AdminUI';
import ServicesManager from '../../components/admin/ServicesManager';
import { usePermissions } from '../../lib/permissions';

const ServicesAdmin = () => {
  const { can } = usePermissions();
  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Services Management"
        subtitle="Services shown on the public website, with PKR starting prices. The same manager lives in Website CMS."
      />
      <ServicesManager readOnly={!can('edit_website') && !can('services')} />
    </div>
  );
};

export default ServicesAdmin;
