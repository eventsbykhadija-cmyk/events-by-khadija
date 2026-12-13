import { useState } from 'react';
import { Bell, Shield, CreditCard, Building } from 'lucide-react';
import { toast } from 'sonner';

const settingsGroups = [
  {
    title: 'Company Profile',
    icon: Building,
    items: [
      { key: 'company_name', label: 'Company Name', type: 'text', placeholder: 'Events by Khadija Inc.' },
      { key: 'company_email', label: 'Company Email', type: 'email', placeholder: 'info@eventelegance.com' },
      { key: 'company_phone', label: 'Company Phone', type: 'tel', placeholder: '+1 (555) 123-4567' },
      { key: 'company_address', label: 'Company Address', type: 'text', placeholder: '123 Event Plaza' },
    ],
  },
  {
    title: 'Notifications',
    icon: Bell,
    items: [
      { key: 'email_notifications', label: 'Email Notifications', type: 'toggle' },
      { key: 'sms_notifications', label: 'SMS Notifications', type: 'toggle' },
      { key: 'whatsapp_notifications', label: 'WhatsApp Notifications', type: 'toggle' },
    ],
  },
  {
    title: 'Security',
    icon: Shield,
    items: [
      { key: 'two_factor_auth', label: 'Two-Factor Authentication', type: 'toggle' },
      { key: 'session_timeout', label: 'Session Timeout (minutes)', type: 'number', placeholder: '60' },
    ],
  },
  {
    title: 'Payment Settings',
    icon: CreditCard,
    items: [
      { key: 'currency', label: 'Default Currency', type: 'text', placeholder: 'PKR' },
      { key: 'tax_rate', label: 'Default Tax Rate (%)', type: 'number', placeholder: '0' },
    ],
  },
];

const Settings = () => {
  const [formData, setFormData] = useState(() => {
    try { return JSON.parse(localStorage.getItem('ebk_settings_v1') || '{}'); } catch { return {}; }
  });

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSave = (e) => {
    e.preventDefault();
    try {
      localStorage.setItem('ebk_settings_v1', JSON.stringify(formData));
      toast.success('Settings saved on this device');
    } catch {
      toast.error('Could not save settings');
    }
  };

  return (
    <div className="p-6 sm:p-8">
      <h1 className="text-2xl font-playfair font-bold text-ink mb-6">Settings</h1>
      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          {settingsGroups.map((group) => (
            <div key={group.title} className="card p-6 mb-6">
              <div className="flex items-center gap-3 mb-6">
                <group.icon size={20} className="text-primary-600" />
                <h3 className="text-lg font-bold text-ink">{group.title}</h3>
              </div>
              <div className="space-y-4">
                {group.items.map((item) => (
                  <div key={item.key} className="space-y-2">
                    <label className="text-sm font-medium text-stone-700">{item.label}</label>
                    {item.type === 'toggle' ? (
                      <div className="relative inline-block w-12 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          name={item.key}
                          checked={formData[item.key] || false}
                          onChange={handleChange}
                          className="appearance-none h-6 w-11 bg-blush rounded-full peer checked:bg-primary-600 transition-colors"
                        />
                        <div className="absolute inset-0 flex items-center pointer-events-none">
                          <div className="left-1 top-1 w-4 h-4 bg-white rounded-full transition-all peer-checked:left-6 peer-checked:translate-x-full shadow"></div>
                        </div>
                      </div>
                    ) : (
                      <input
                        type={item.type}
                        name={item.key}
                        value={formData[item.key] || ''}
                        onChange={handleChange}
                        className="input-field"
                        placeholder={item.placeholder}
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
          <button onClick={handleSave} className="btn-primary w-auto">
            Save All Settings
          </button>
        </div>
        <div className="card p-6 bg-beige/70 border border-champagne-200">
          <div className="space-y-6">
            <div>
              <h4 className="font-bold text-ink mb-2">Company Information</h4>
              <p className="text-sm text-stone-600">Events by Khadija Management System v1.0</p>
            </div>
            <div>
              <h4 className="font-bold text-ink mb-2">System Status</h4>
              <p className="text-sm text-green-600 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                All Systems Operational
              </p>
            </div>
            <div>
              <h4 className="font-bold text-ink mb-2">Database</h4>
              <p className="text-sm text-stone-600">Supabase PostgreSQL</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;