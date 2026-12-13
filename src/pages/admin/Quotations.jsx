import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Search } from 'lucide-react';
import { money } from '../../lib/finance';

const Quotations = () => {
  const [quotations, setQuotations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchQuotations();
  }, []);

  const fetchQuotations = async () => {
    try {
      const { data, error } = await supabase
        .from('quotations')
        .select('*')
        .order('created_at', { ascending: false });
      if (!error) setQuotations(data || []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const updateStatus = async (id, status) => {
    await supabase.from('quotations').update({ status }).eq('id', id);
    fetchQuotations();
  };

  const filtered = quotations.filter(q =>
    q.customer_name?.toLowerCase().includes(search.toLowerCase()) ||
    q.quotation_id?.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return <div className="flex h-screen items-center justify-center"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div></div>;

  return (
    <div className="p-6 sm:p-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
        <div>
          <h1 className="text-2xl font-playfair font-bold text-ink">Quotations</h1>
          <p className="text-stone-600">Manage customer quotations</p>
        </div>
        <div className="relative">
          <Search size={18} className="absolute left-3 top-3 text-gray-400" />
          <input
            type="text"
            placeholder="Search quotations..."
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
              <th className="px-4 py-3 text-left text-xs font-semibold text-stone-500 uppercase">Quote ID</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-stone-500 uppercase">Customer</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-stone-500 uppercase">Amount</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-stone-500 uppercase">Status</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-stone-500 uppercase">Date</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-stone-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-champagne-200">
            {filtered.length > 0 ? filtered.map((q) => (
              <tr key={q.id} className="hover:bg-beige/70">
                <td className="px-4 py-3 text-ink font-medium">{q.quotation_id}</td>
                <td className="px-4 py-3 text-stone-600">{q.customer_name}</td>
                <td className="px-4 py-3 text-stone-600">{money(q.total_amount || 0)}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                    q.status === 'draft' ? 'bg-beige text-stone-700' :
                    q.status === 'sent' ? 'bg-sage-100 text-sage-700' :
                    q.status === 'viewed' ? 'bg-rosegold-100 text-rosegold-700' :
                    q.status === 'accepted' ? 'bg-green-100 text-green-700' :
                    q.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'
                  }`}>{q.status}</span>
                </td>
                <td className="px-4 py-3 text-stone-600">{q.created_at?.slice(0, 10)}</td>
                <td className="px-4 py-3">
                  <div className="flex gap-2">
                    <button onClick={() => updateStatus(q.id, 'sent')} className="text-xs text-primary-600 hover:underline">Send</button>
                    <button onClick={() => updateStatus(q.id, 'accepted')} className="text-xs text-green-600 hover:underline">Accept</button>
                  </div>
                </td>
              </tr>
            )) : (
              <tr><td colSpan="6" className="px-4 py-8 text-center text-stone-500">No quotations found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Quotations;