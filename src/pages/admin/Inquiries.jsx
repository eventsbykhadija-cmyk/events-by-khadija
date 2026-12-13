import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Search } from 'lucide-react';

const Inquiries = () => {
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchInquiries();
  }, []);

  const fetchInquiries = async () => {
    try {
      const { data, error } = await supabase
        .from('inquiries')
        .select('*')
        .order('created_at', { ascending: false });
      if (!error) setInquiries(data || []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const updateStatus = async (id, status) => {
    await supabase.from('inquiries').update({ status }).eq('id', id);
    fetchInquiries();
  };

  const filtered = inquiries.filter(i =>
    i.customer_name?.toLowerCase().includes(search.toLowerCase()) ||
    i.inquiry_id?.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return <div className="flex h-screen items-center justify-center"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div></div>;

  return (
    <div className="p-6 sm:p-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
        <div>
          <h1 className="text-2xl font-playfair font-bold text-ink">Inquiries</h1>
          <p className="text-stone-600">Manage customer event inquiries</p>
        </div>
        <div className="relative">
          <Search size={18} className="absolute left-3 top-3 text-gray-400" />
          <input
            type="text"
            placeholder="Search inquiries..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field pl-10"
          />
        </div>
      </div>

      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-beige/70 border-b border-champagne-200">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold text-stone-500 uppercase">ID</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-stone-500 uppercase">Customer</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-stone-500 uppercase">Event Type</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-stone-500 uppercase">Date</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-stone-500 uppercase">Budget</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-stone-500 uppercase">Status</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-stone-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-champagne-200">
            {filtered.length > 0 ? filtered.map((inq) => (
              <tr key={inq.id} className="hover:bg-beige/70">
                <td className="px-4 py-3 text-ink font-medium">{inq.inquiry_id}</td>
                <td className="px-4 py-3">
                  <div>
                    <div className="text-ink font-medium">{inq.customer_name}</div>
                    <div className="text-xs text-stone-500">{inq.phone_number}</div>
                  </div>
                </td>
                <td className="px-4 py-3 text-stone-600">{inq.event_type}</td>
                <td className="px-4 py-3 text-stone-600">{inq.event_date}</td>
                <td className="px-4 py-3 text-stone-600">${inq.estimated_budget || 'N/A'}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                    inq.status === 'new' ? 'bg-yellow-100 text-yellow-700' :
                    inq.status === 'contacted' ? 'bg-sage-100 text-sage-700' :
                    inq.status === 'quoted' ? 'bg-rosegold-100 text-rosegold-700' :
                    inq.status === 'converted' ? 'bg-green-100 text-green-700' : 'bg-beige text-stone-700'
                  }`}>{inq.status}</span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-2">
                    <button onClick={() => updateStatus(inq.id, 'contacted')} className="text-xs text-primary-600 hover:underline">Contact</button>
                    <button onClick={() => updateStatus(inq.id, 'quoted')} className="text-xs text-primary-600 hover:underline">Quote</button>
                  </div>
                </td>
              </tr>
            )) : (
              <tr><td colSpan="7" className="px-4 py-8 text-center text-stone-500">No inquiries found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Inquiries;