import React, { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { toast } from 'sonner';

const SecuritySettings = () => {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);

  const valid = (p) => p.length >= 12 && /[A-Z]/.test(p) && /[a-z]/.test(p) && /[0-9]/.test(p) && /[^A-Za-z0-9]/.test(p);

  const submit = async (e) => {
    e.preventDefault();
    if (next !== confirm) { toast.error('Passwords do not match'); return; }
    if (!valid(next)) { toast.error('Password must be 12+ chars with upper, lower, number, special'); return; }
    setLoading(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const { error: signInErr } = await supabase.auth.signInWithPassword({ email: userData?.user?.email, password: current });
      if (signInErr) throw signInErr;
      const { error } = await supabase.auth.updateUser({ password: next });
      if (error) throw error;
      toast.success('Password changed successfully');
      setCurrent(''); setNext(''); setConfirm('');
    } catch (err) {
      toast.error(err.message || 'Failed to change password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 max-w-xl">
      <h1 className="text-2xl font-bold mb-4">Security Settings</h1>
      <form onSubmit={submit} className="space-y-4">
        <input type="password" placeholder="Current password" value={current} onChange={(e) => setCurrent(e.target.value)} className="w-full border p-2 rounded" required />
        <input type="password" placeholder="New password" value={next} onChange={(e) => setNext(e.target.value)} className="w-full border p-2 rounded" required />
        <input type="password" placeholder="Confirm new password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="w-full border p-2 rounded" required />
        <button disabled={loading} className="btn-primary px-4 py-2">{loading ? 'Saving...' : 'Change Password'}</button>
      </form>
    </div>
  );
};

export default SecuritySettings;
EOF